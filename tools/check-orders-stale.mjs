// Online Orders says when the feed is down, instead of "No active orders right now" (Jarvis 12/24).
// For 28 h on 12/23–24 no Order Manager tab pushed (Otter was signed out on the always-on Mac), and both Online Orders
// cards said "No active orders right now": a dead feed read as a quiet night.
//
//     node tools/check-orders-stale.mjs
//
// It RUNS the real loader and card (loadLiveOrders, liveOrdersHTML, and the block from "Is the orders feed running?")
// out of index.html, against a stand-in for the orders server, this device's storage, the page's visibility and the
// clock. The same file runs beside the Control Tower and the Watch Tower. Made-up orders and key. Times are built in
// local time, so an expected "4:12 PM" holds in any time zone.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0, good = 0;
const ok = (t, c, x) => { if (c) good++; else bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 500))); };
const brace = (from) => { const i = src.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } } return ''; };
const line = (from) => { const i = src.indexOf(from); return i < 0 ? '' : src.slice(i, src.indexOf('\n', i)); };
const BLOCK = (() => { const a = src.indexOf('// ---- Is the orders feed running? (Jarvis 12/24) ----'), b = src.indexOf('async function loadLiveOrders(){'); return a >= 0 && b > a ? src.slice(a, b) : ''; })();
const P = {
  api: line("const ORDERS_API='"), hold: line('const ORDERS_HOLD_MS='), lo: line('let liveOrders=null;'), loAt: line('let liveOrdersAt=null;'),
  snap: line('let ordersSnapshot='), ascii: line('function ctAsciiKey(k){'), okey: line('function ordersKey(){'), refused: line('function ordersKeyRefused(){'),
  esc: line('function esc(s){'), save: line('function saveOrdersSnapshot(orders){'), fresh: line('function snapshotFresh(){'),
  load: brace('async function loadLiveOrders(){'), list: brace('function liveOrdersHTML(){'),
};
const missing = Object.entries(P).filter(([, v]) => !v).map(([k]) => k).concat(BLOCK ? [] : ['the feed block']);
ok('(the orders loader, the card and the feed block are where this check expects them)', !missing.length, missing);
if (missing.length) { console.log(`\n${bad} FAILED`); process.exit(1); }

const KEY = 'ctord-Made_Up.Key-7';   // made up; never a real key
const T = (h, m, s = 0, day = 24) => new Date(2026, 11, day, h, m, s).getTime();
const iso = (t) => new Date(t).toISOString();
const ORDER = { name: 'Test Guest', items: '2 Made-Up Pizza', eta: '6:15 PM', fulfillment: 'Pickup' };
const answer = {
  up: (orders, updatedAt) => async () => ({ ok: true, status: 200, json: async () => ({ orders, updatedAt }) }),
  status: (n) => async () => ({ ok: false, status: n, json: async () => ({ error: 'x' }) }),
  down: () => async () => { throw new TypeError('Failed to fetch'); },
};
// one device: its own page, clock and visibility; `store` is its storage, so a second device() on the same store is a reload
function device({ now, store = {}, reply }) {
  if (!('ct_orders_key' in store)) store.ct_orders_key = KEY;
  const clock = { t: now };
  class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
  const listeners = [], els = { 'live-orders-list': { innerHTML: '' }, 'live-orders-badge': { textContent: '' } };
  const doc = { hidden: false, addEventListener: (t, f) => { if (t === 'visibilitychange') listeners.push(f); }, getElementById: (id) => els[id] || null };
  const ls = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  let r = reply; const sent = [], logged = [];
  const f = async (url, opts = {}) => { sent.push({ url: String(url), tok: new Headers(opts.headers || {}).get('x-orders-token') }); return r(); };
  const api = new Function('fetch', 'localStorage', 'document', 'console', 'Date', 'Headers',
    [P.api, P.hold, P.lo, P.loAt, P.snap, P.ascii, P.okey, P.refused, P.esc, P.save, P.fresh, BLOCK, P.load, P.list].join('\n') +
    '\nreturn { load: loadLiveOrders, draw: liveOrdersHTML };')(f, ls, doc, { error: (...a) => logged.push(a.map(String).join(' ')) }, FakeDate, Headers);
  return {
    ...api, store, sent, logged,
    reply: (x) => { r = x; }, at: (t) => { clock.t = t; },
    list: () => els['live-orders-list'].innerHTML, badge: () => els['live-orders-badge'].textContent,
    sleep: () => { doc.hidden = true; listeners.forEach((g) => g()); },
    wake: () => { doc.hidden = false; listeners.forEach((g) => g()); },
  };
}
const say = (h) => String(h).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();   // the card as read
const DOWN = /Online orders feed is down/, UNREACHED = /Can’t reach the online orders server/;

console.log('1. the feed is running: the card as before');
{
  const D = device({ now: T(16, 40), store: { ct_orders_feed_at: String(T(16, 12)) }, reply: answer.up([], iso(T(16, 39, 55))) });
  ok('before its first check comes back: "Loading orders…", even with an old push time kept on the device (judged only once a check is back)', /Loading orders…/.test(D.draw()) && !DOWN.test(D.draw()), say(D.draw()));
  await D.load();
  ok('a push 5 s ago, no orders: "No active orders right now", badge "0 active"', /No active orders right now/.test(D.list()) && !DOWN.test(D.list()) && D.badge() === '0 active', { list: say(D.list()), badge: D.badge() });
  D.reply(answer.up([ORDER], iso(T(16, 40, 5)))); D.at(T(16, 40, 8)); await D.load();
  ok('…a push with an order: the order as before, no warning, no "Last known", badge "1 active"', /Test Guest/.test(D.list()) && !/feed is down|Last known/.test(D.list()) && D.badge() === '1 active', { list: say(D.list()), badge: D.badge() });
  ok('…and the key went in its header, never the address, as before', D.sent.every((c) => c.tok === KEY && !c.url.includes(KEY) && !/[?&]key=/.test(c.url)), D.sent);
}

console.log('\n2. the feed stopped: the server still answers, its last push long ago');
{
  const D = device({ now: T(16, 40), reply: answer.up([], iso(T(16, 12))) });
  await D.load();
  const t = say(D.list());
  ok('⭐ no push for 28 min: "⚠ Online orders feed is down: no update from Otter since 4:12 PM (28 min ago)."', t.includes('⚠ Online orders feed is down: no update from Otter since 4:12 PM (28 min ago).'), t);
  ok('…new orders won’t show here, and where to look', t.includes('New online orders won’t show here. Check Otter directly. The Otter tab on the always-on Mac may be closed or signed out.'), t);
  ok('⛔ …never "No active orders right now"', !/No active orders/.test(D.list()), t);
  ok('…the badge says "⚠ not updating", not "0 active"', D.badge() === '⚠ not updating', D.badge());
}

console.log('\n3. the line is 2 minutes after the last push');
{
  const D = device({ now: T(16, 12, 10), reply: answer.up([], iso(T(16, 12))) });
  await D.load();
  D.at(T(16, 14) - 1); await D.load();
  ok('1:59.999 after it: running', /No active orders right now/.test(D.list()) && !DOWN.test(D.list()), say(D.list()));
  D.at(T(16, 14)); await D.load();
  ok('⭐ 2:00 after it: down', DOWN.test(D.list()), say(D.list()));
}

console.log('\n4. ⭐ never a push on this device and updatedAt null (every host iPad on 12/24, Jarvis 1)');
{
  const store = {};
  const D = device({ now: T(17, 0), store, reply: answer.up([], null) });
  await D.load();
  const t = say(D.list());
  ok('⭐ down at once: "⚠ Online orders feed is down: no update from Otter since this device started watching at 5:00 PM (under a minute ago)."',
    t.includes('⚠ Online orders feed is down: no update from Otter since this device started watching at 5:00 PM (under a minute ago).'), t);
  ok('⛔ …never "No active orders right now", and never a blank time', !/No active orders/.test(D.list()) && /started watching at \d{1,2}:\d\d [AP]M \(/.test(t), t);
  ok('…the badge: "⚠ not updating"', D.badge() === '⚠ not updating', D.badge());
  D.at(T(17, 12)); await D.load();
  ok('12 min later, still nothing: "…at 5:00 PM (12 min ago)."', say(D.list()).includes('since this device started watching at 5:00 PM (12 min ago).'), say(D.list()));
  const R = device({ now: T(17, 20), store, reply: answer.up([], null) });   // the page reloads, same device
  await R.load();
  ok('⭐ after a reload it still counts from 5:00 PM (kept on the device), not from the reload', say(R.list()).includes('since this device started watching at 5:00 PM (20 min ago).'), say(R.list()));
  R.reply(answer.up([], iso(T(17, 20, 30)))); R.at(T(17, 20, 31)); await R.load();
  ok('the reader comes back (Otter signed in again): "No active orders right now", badge "0 active"', /No active orders right now/.test(R.list()) && !DOWN.test(R.list()) && R.badge() === '0 active', { list: say(R.list()), badge: R.badge() });
  ok('…and that push is kept on the device', store.ct_orders_feed_at === String(T(17, 20, 30)) && store.ct_orders_feed_stamp === iso(T(17, 20, 30)), { at: store.ct_orders_feed_at, stamp: store.ct_orders_feed_stamp });
}

console.log('\n5. a backend restart, and the orders held across it (Jarvis 2)');
{
  const D = device({ now: T(16, 12, 0), reply: answer.up([ORDER], iso(T(16, 12, 0))) });
  await D.load();
  D.reply(answer.up([], null)); D.at(T(16, 12, 20)); await D.load();
  ok('restarted 20 s after a push (updatedAt null, list empty): the held order stays, no alarm', /Test Guest/.test(D.list()) && !/feed is down|Last known/.test(D.list()) && D.badge() === '1 active', { list: say(D.list()), badge: D.badge() });
  D.at(T(16, 14, 30)); await D.load();
  const t = say(D.list());
  ok('⭐ 2½ min and still no push, the held order on the card: down, and the order is labelled "Last known orders, from 4:12 PM (2 min ago):" before it',
    t.includes('⚠ Online orders feed is down: no update from Otter since 4:12 PM (2 min ago).') && t.includes('Last known orders, from 4:12 PM (2 min ago):') && t.indexOf('Last known orders') < t.indexOf('Test Guest'), t);
  D.at(T(16, 15, 30)); await D.load();
  ok('past the 3-minute hold the order goes; the card still says down, never "No active orders"', !/Test Guest/.test(D.list()) && DOWN.test(D.list()) && !/No active orders/.test(D.list()), say(D.list()));
}

console.log('\n6. a reload during a backend restart: the push time is kept on the device');
{
  const store = {};
  const A = device({ now: T(16, 12, 0), store, reply: answer.up([], iso(T(16, 12, 0))) });
  await A.load();
  const B = device({ now: T(16, 12, 30), store, reply: answer.up([], null) });
  await B.load();
  ok('⭐ reloaded 30 s after a push while the backend restarts: no false alarm', /No active orders right now/.test(B.list()) && !DOWN.test(B.list()), say(B.list()));
  B.at(T(16, 14, 1)); await B.load();
  ok('…and still none from the reader 2 min after that push: down', DOWN.test(B.list()) && say(B.list()).includes('since 4:12 PM (2 min ago)'), say(B.list()));
}

console.log('\n7. the orders server can’t be reached');
{
  const D = device({ now: T(16, 12, 0), reply: answer.up([ORDER], iso(T(16, 12, 0))) });
  await D.load();
  D.reply(answer.down()); D.at(T(16, 12, 30)); await D.load();
  ok('no answer 30 s after a push: the card stays as it was, no alarm (a blip)', /Test Guest/.test(D.list()) && !/Can’t reach|Last known/.test(D.list()), say(D.list()));
  D.at(T(16, 14, 10)); await D.load();
  const t = say(D.list());
  ok('⭐ no answer for 2 min: "⚠ Can’t reach the online orders server: no update from Otter since 4:12 PM (2 min ago)."',
    t.includes('⚠ Can’t reach the online orders server: no update from Otter since 4:12 PM (2 min ago).') && t.includes('New online orders won’t show here until it’s back. Check Otter directly.'), t);
  ok('…the order still shown is "Last known orders, from 4:12 PM", and the badge says not updating', t.includes('Last known orders, from 4:12 PM (2 min ago):') && D.badge() === '⚠ not updating', { t, badge: D.badge() });
  ok('…and each failure is still logged, as before', D.logged.length === 2 && D.logged.every((l) => /^live orders TypeError: Failed to fetch/.test(l)), D.logged);
  D.reply(answer.status(502)); D.at(T(16, 14, 20)); await D.load();
  ok('a 502 (Render mid-deploy) counts the same: can’t reach', UNREACHED.test(D.list()), say(D.list()));
  D.reply(answer.up([], iso(T(16, 14, 25)))); D.at(T(16, 14, 26)); await D.load();
  ok('back, with a fresh push: "No active orders right now", badge "0 active"', /No active orders right now/.test(D.list()) && !/Can’t reach|feed is down/.test(D.list()) && D.badge() === '0 active', { list: say(D.list()), badge: D.badge() });
  D.reply(answer.status(502)); D.at(T(16, 16, 30)); await D.load();
  ok('a 502 right after a good answer, 2 min after the last push: can’t reach (not "feed is down")', UNREACHED.test(D.list()) && !DOWN.test(D.list()) && say(D.list()).includes('since 4:14 PM (2 min ago)'), say(D.list()));
  // no answer for 8 minutes, then the server answers with the reader's last push: it died at 4:12
  const F = device({ now: T(16, 11, 50), reply: answer.up([], iso(T(16, 11, 45))) });
  await F.load();
  F.reply(answer.down()); for (const m of [12, 14, 16, 18, 20]) { F.at(T(16, m, 0)); await F.load(); }
  F.reply(answer.up([], iso(T(16, 12, 0)))); F.at(T(16, 20, 10)); await F.load();
  ok('⭐ no answer for 8 min, then the server answers with the reader’s last push (4:12): down at once, since 4:12 PM (8 min ago); a failed check never dates a push',
    say(F.list()).includes('⚠ Online orders feed is down: no update from Otter since 4:12 PM (8 min ago).'), say(F.list()));
  // a reload while the server can't be reached, 30 s after a push with an order
  const store = {};
  const G = device({ now: T(16, 12, 0), store, reply: answer.up([ORDER], iso(T(16, 12, 0))) });
  await G.load();
  const H = device({ now: T(16, 12, 30), store, reply: answer.down() });
  await H.load();
  ok('a reload while the server can’t be reached, 30 s after a push with an order: the order is held, no alarm (as before)', /Test Guest/.test(H.list()) && !/Can’t reach|Last known|Loading/.test(H.list()), say(H.list()));
}

console.log('\n8. the first check gets no answer, nothing ever seen');
{
  const D = device({ now: T(17, 0), reply: answer.down() });
  await D.load();
  const t = say(D.list());
  ok('⭐ not "Loading orders…" forever: "⚠ Can’t reach the online orders server: no update from Otter since this device started watching at 5:00 PM (under a minute ago)."',
    t.includes('⚠ Can’t reach the online orders server: no update from Otter since this device started watching at 5:00 PM (under a minute ago).') && !/Loading orders|No active orders/.test(D.list()), t);
  const E = device({ now: T(17, 0), reply: answer.status(502) });
  await E.load();
  ok('…a 502 as its first answer: the same, not "Loading orders…" forever', say(E.list()).includes('⚠ Can’t reach the online orders server: no update from Otter since this device started watching at 5:00 PM') && !/Loading orders/.test(E.list()), say(E.list()));
}

console.log('\n9. the server still holds the last list it was sent');
{
  const D = device({ now: T(16, 40), reply: answer.up([ORDER], iso(T(16, 12))) });
  await D.load();
  const t = say(D.list());
  ok('⭐ an order from the 4:12 PM push shows only under "Last known orders, from 4:12 PM (28 min ago):", after the warning, so it never looks current',
    DOWN.test(t) && t.includes('Last known orders, from 4:12 PM (28 min ago):') && t.indexOf('feed is down') < t.indexOf('Last known orders') && t.indexOf('Last known orders') < t.indexOf('Test Guest'), t);
}

console.log('\n10. back from sleep (Jarvis 3)');
{
  const asleep = async () => { const D = device({ now: T(16, 12, 0), reply: answer.up([], iso(T(16, 12, 0))) }); await D.load(); D.at(T(16, 12, 10)); D.sleep(); return D; };
  const A = await asleep(); A.at(T(16, 42, 0)); A.wake();
  ok('⭐ 30 min asleep, redrawn before its first check comes back: judged as it stood when it went to sleep, no flash of "down, 30 min ago"', /No active orders right now/.test(A.draw()) && !DOWN.test(A.draw()), say(A.draw()));
  A.reply(answer.up([], iso(T(16, 41, 55)))); A.at(T(16, 42, 1)); await A.load();
  ok('…its first check comes back with the feed running: no alarm', /No active orders right now/.test(A.list()) && !DOWN.test(A.list()), say(A.list()));
  const B = await asleep(); B.at(T(16, 42, 0)); B.wake();
  B.at(T(16, 42, 1)); await B.load();   // the feed died while it slept: still the 4:12 push
  ok('⭐ the feed died while it slept: its first check comes back and the card says down at once, since 4:12 PM (30 min ago)', say(B.list()).includes('no update from Otter since 4:12 PM (30 min ago).'), say(B.list()));
  const C = await asleep(); C.at(T(16, 42, 0)); C.wake();
  C.at(T(16, 42, 19)); const c19 = C.draw(); C.at(T(16, 42, 20)); const c20 = C.draw();
  ok('no check comes back at all: from 20 s after waking it goes by the real clock (a stuck request can’t hide a dead feed)', !DOWN.test(c19) && say(c20).includes('no update from Otter since 4:12 PM (30 min ago).'), { c19: say(c19), c20: say(c20) });
  const E = await asleep(); E.at(T(16, 30)); await E.load(); E.at(T(16, 42, 0)); E.wake();
  ok('a check that came back while it was still asleep doesn’t count as the one after waking', !DOWN.test(E.draw()), say(E.draw()));
  // Wi-Fi still reconnecting as it wakes (Jarvis 12/24): only a check that reaches the server ends the hold early
  const F = await asleep(); F.at(T(16, 42, 0)); F.wake();
  F.reply(answer.down()); F.at(T(16, 42, 1)); await F.load();
  ok('⭐ its first check after waking can’t reach the server (Wi-Fi still reconnecting): no flash of "can’t reach … 30 min ago"', /No active orders right now/.test(F.list()) && !UNREACHED.test(F.list()) && !DOWN.test(F.list()), say(F.list()));
  F.reply(answer.up([], iso(T(16, 42, 3)))); F.at(T(16, 42, 6)); await F.load();
  ok('…the next one reaches it, the feed running: no alarm', /No active orders right now/.test(F.list()) && !UNREACHED.test(F.list()) && !DOWN.test(F.list()), say(F.list()));
  const G = await asleep(); G.at(T(16, 42, 0)); G.wake(); G.reply(answer.down());
  G.at(T(16, 42, 10)); await G.load(); const g10 = say(G.list());
  G.at(T(16, 42, 20)); await G.load();
  ok('…no check reaches it: from 20 s after waking it says so, can’t reach, since 4:12 PM (30 min ago)', !UNREACHED.test(g10) && say(G.list()).includes('⚠ Can’t reach the online orders server: no update from Otter since 4:12 PM (30 min ago).'), { g10, g20: say(G.list()) });
  // asleep again: a glance with no check back keeps the clock of the sleep before it; a longer wake gives the new sleep's
  const H = await asleep(); H.at(T(16, 42, 0)); H.wake(); H.at(T(16, 42, 5)); H.sleep(); H.at(T(17, 0, 0)); H.wake();
  ok('a 5-second glance with no check back, asleep again, woken at 5:00: still judged as at 4:12, no flash', /No active orders right now/.test(H.draw()) && !DOWN.test(H.draw()), say(H.draw()));
  G.at(T(16, 42, 30)); await G.load(); G.sleep(); G.at(T(17, 10, 0)); G.wake();
  ok('⭐ 30 s awake, the last 10 saying it can’t reach the server, asleep, woken: it still says so (not the list as it stood at 4:12)', say(G.draw()).includes('⚠ Can’t reach the online orders server: no update from Otter since 4:12 PM (30 min ago).'), say(G.draw()));
}

console.log('\n11. either clock wrong: the card still tells the truth after the next push (no Date header needed)');
{
  // the server's clock an hour ahead; the reader pushing, then stopped
  const A = device({ now: T(16, 0, 0), reply: answer.up([], iso(T(17, 0, 0))) });
  await A.load();
  A.reply(answer.up([], iso(T(17, 0, 15)))); A.at(T(16, 0, 15)); await A.load();
  ok('server clock an hour ahead, the reader pushing: running', /No active orders right now/.test(A.list()) && !DOWN.test(A.list()), say(A.list()));
  A.at(T(16, 2, 14)); await A.load();
  ok('…the reader stops (the same stamp again): still running 1:59 after its last push', !DOWN.test(A.list()), say(A.list()));
  A.at(T(16, 2, 16)); await A.load();
  ok('⭐ …and down 2 min after it, not an hour later (a repeated stamp is no push)', DOWN.test(A.list()) && say(A.list()).includes('since 4:00 PM (2 min ago)'), say(A.list()));
  const R = device({ now: T(16, 2, 30), store: A.store, reply: answer.up([], iso(T(17, 0, 15))) });   // a reload doesn't make that stamp new again
  await R.load();
  ok('⭐ …a reload doesn’t make that stamp new again: still down', DOWN.test(R.list()), say(R.list()));
  // the server's clock 3 minutes behind (or the iPad's 3 minutes fast), the reader pushing every 15 s
  const B = device({ now: T(16, 0, 0), reply: answer.up([], iso(T(15, 57, 0))) });
  await B.load();
  const first = say(B.list());
  B.reply(answer.up([], iso(T(15, 57, 15)))); B.at(T(16, 0, 10)); await B.load();
  ok('⭐ server clock 3 min behind: at worst the first check reads down; the next new push clears it', /No active orders right now/.test(B.list()) && !DOWN.test(B.list()), { first, then: say(B.list()) });
  B.reply(answer.up([], iso(T(15, 57, 30)))); B.at(T(16, 0, 20)); await B.load();   // its last push: seen at 4:00:20, made after the 4:00:10 check
  B.at(T(16, 2, 9)); await B.load();
  const b209 = say(B.list()); B.at(T(16, 2, 11)); await B.load();
  ok('…then the reader stops: running until 2 min after its last push (dated to the check window it arrived in, at the earliest), then down', !DOWN.test(b209) && DOWN.test(B.list()) && say(B.list()).includes('since 4:00 PM (2 min ago)'), { b209, b211: say(B.list()) });
  // a reload with that clock: its first new push is dated by the stamp alone, earlier than the one kept on the device
  const C = device({ now: T(16, 0, 0), reply: answer.up([], iso(T(15, 57, 0))) });
  await C.load();
  C.reply(answer.up([], iso(T(15, 57, 15)))); C.at(T(16, 0, 10)); await C.load();
  const C2 = device({ now: T(16, 0, 25), store: C.store, reply: answer.up([], iso(T(15, 57, 30))) });
  await C2.load();
  ok('⭐ …and a reload with that clock doesn’t move the push time back (else a false alarm on every reload)', /No active orders right now/.test(C2.list()) && !DOWN.test(C2.list()), say(C2.list()));
  // the iPad's clock an hour fast, then set right just as the reader stops (Jarvis 12/24)
  const F = device({ now: T(17, 0, 0), reply: answer.up([], iso(T(16, 0, 0))) });
  await F.load();
  F.reply(answer.up([], iso(T(16, 0, 15)))); F.at(T(17, 0, 15)); await F.load();   // dated 5:00:00 by this iPad's clock
  F.at(T(16, 0, 30)); await F.load();                                               // set right; the reader has stopped (the same stamp)
  F.at(T(16, 2, 29)); await F.load(); const f229 = say(F.list());
  F.at(T(16, 2, 31)); await F.load();
  ok('⭐ the iPad’s clock an hour fast, then set right as the reader stops: down 2 min after the change, not an hour later', !DOWN.test(f229) && DOWN.test(F.list()) && say(F.list()).includes('since 4:00 PM (2 min ago)'), { f229, f231: say(F.list()) });
  const FR = device({ now: T(16, 2, 31), store: F.store, reply: answer.up([], iso(T(16, 0, 15))) });
  await FR.load();
  ok('…a reload after the change: still down (the time pulled back is the one kept)', DOWN.test(FR.list()), say(FR.list()));
  const W = device({ now: T(17, 0, 0), reply: answer.up([], null) });   // never a push, the iPad's clock an hour fast
  await W.load();
  W.at(T(16, 0, 30)); await W.load();
  ok('never a push, then the iPad’s clock set back an hour: "started watching at 4:00 PM", not a time still to come', say(W.list()).includes('since this device started watching at 4:00 PM (under a minute ago).') && !say(W.list()).includes('5:00 PM'), say(W.list()));
  // the safe side, on purpose: the server's clock an hour ahead, then set right while the reader keeps pushing
  const S = device({ now: T(16, 0, 0), reply: answer.up([], iso(T(17, 0, 0))) });
  await S.load();
  for (const [at, st] of [[T(16, 0, 15), T(17, 0, 15)], [T(16, 0, 30), T(16, 0, 30)], [T(16, 1, 0), T(16, 1, 0)], [T(16, 2, 20), T(16, 2, 20)]]) { S.reply(answer.up([], iso(st))); S.at(at); await S.load(); }
  ok('the server’s clock an hour ahead, then set right as the reader keeps pushing: down, never quiet, until real time passes its 5:00 stamp (the safe side, on purpose)', DOWN.test(S.list()), say(S.list()));
}

console.log('\n12. what the server sends is never put on the page by this');
{
  for (const junk of ['<img src=x onerror=alert(1)>', 12345, '1', '2026-12-24', { t: 1 }]) {
    const D = device({ now: T(17, 0), reply: answer.up([], junk) });
    await D.load();
    const t = say(D.list());
    ok('updatedAt ' + JSON.stringify(junk) + ': not a push time (never seen), and none of it on the card', t.includes('since this device started watching at 5:00 PM') && !D.list().includes('<img') && !/onerror|12345/.test(D.list()) && !D.store.ct_orders_feed_at, t);
  }
}

console.log('\n13. the push time only moves forward, and the 12-hour clock and dates read right');
{
  const D = device({ now: T(16, 12, 5), reply: answer.up([], iso(T(16, 12, 0))) });
  await D.load();
  D.reply(answer.up([], iso(T(16, 5, 0)))); D.at(T(16, 12, 10)); await D.load();
  ok('an answer stamped earlier than the push already seen (another copy of the server, mid-deploy) is no push: the time doesn’t move either way', D.store.ct_orders_feed_at === String(T(16, 12, 0)) && D.store.ct_orders_feed_stamp === iso(T(16, 12, 0)) && !DOWN.test(D.list()), { at: D.store.ct_orders_feed_at, stamp: D.store.ct_orders_feed_stamp });
  // two copies answering in turn, both frozen (a dead reader mid-deploy): never counted as pushes
  D.reply(answer.up([], iso(T(16, 12, 0)))); D.at(T(16, 13, 0)); await D.load();
  D.reply(answer.up([], iso(T(16, 5, 0)))); D.at(T(16, 13, 30)); await D.load();
  D.reply(answer.up([], iso(T(16, 12, 0)))); D.at(T(16, 14, 0)); await D.load();
  ok('⭐ two copies of the server answering in turn, both frozen: no push, so down 2 min after the real last one', DOWN.test(D.list()) && say(D.list()).includes('since 4:12 PM (2 min ago)'), say(D.list()));
  const N = device({ now: T(12, 40), reply: answer.up([], iso(T(12, 5))) });
  await N.load();
  ok('a push at 12:05 PM reads "12:05 PM", not "0:05 PM"', say(N.list()).includes('since 12:05 PM (35 min ago)'), say(N.list()));
  const Y = device({ now: T(16, 40, 0, 24), reply: answer.up([], iso(T(23, 38, 0, 23))) });
  await Y.load();
  ok('a push from yesterday reads with its date: "since 12/23 11:38 PM (17 h ago)"', say(Y.list()).includes('since 12/23 11:38 PM (17 h ago)'), say(Y.list()));
  const W = device({ now: T(16, 40, 0, 24), reply: answer.up([], iso(T(16, 40, 0, 20))) });
  await W.load();
  ok('…and one from days ago: "since 12/20 4:40 PM (4 days ago)"', say(W.list()).includes('since 12/20 4:40 PM (4 days ago)'), say(W.list()));
}

console.log('\n14. no key, or a refused key: their own lines, as before');
{
  const N = device({ now: T(17, 0), store: { ct_orders_key: '' }, reply: answer.up([], null) });
  await N.load();
  ok('no key: "Not connected — connect the orders feed", nothing sent, no feed warning', /Not connected/.test(N.list()) && !N.sent.length && !/feed is down|Can’t reach/.test(N.list()), say(N.list()));
  const K = device({ now: T(17, 0), reply: answer.status(401) });
  await K.load();
  ok('a refused key (401): "Access key rejected — re-enter key", no feed warning', /Access key rejected/.test(K.list()) && !/feed is down|Can’t reach/.test(K.list()), say(K.list()));
}

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
